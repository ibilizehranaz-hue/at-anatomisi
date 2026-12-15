function Data = extract_solution_data_horse_v9(model,study,trajectory) %place MocoTrajectory data from a into a struct (MOCO 1.0)

                                                        
import org.opensim.modeling.*;
  %% States % controls
ST_table=trajectory.exportToStatesTable();
states=osimTableToStruct(ST_table);

controls_table=trajectory.exportToControlsTable();
controls=osimTableToStruct(controls_table);

time=trajectory.getTimeMat;

 %% fiber combined
 
 outputPaths_fiber = StdVectorString();
 outputPaths_fiber.add('.*active_fiber_force');
 outputPaths_fiber.add('.*passive_fiber_force');
 outputPaths_fiber.add('.*fiber_length');
 outputPaths_fiber.add('.*fiber_velocity');
 outputPaths_fiber.add('.*fiber_active_power');
 outputPaths_fiber.add('.*fiber_passive_power');
 outputPaths_fiber.add('.*normalized_fiber_length');
 outputPaths_fiber.add('.*normalized_fiber_velocity');
 outputPaths_fiber.add('.*activation');
 outputPaths_fiber.add('.*excitation');
 outputPaths_fiber.add('.*active_force_length_multiplier');
 
 fiber_combined_table=study.analyze(trajectory, outputPaths_fiber);
 
 fiber=osimTableToStruct(fiber_combined_table);

%% tendon force 

%If the dynamics are set to explicit mode, you will get NaN columns
%pertaining to the implicit tendon forces. This wouldn't be a problem, but
%the function osimTableToStruct requires a user input when renaming those
%columns. This hinders auto processing, so if you don't use implicit tendon
%dynamics, you can just remove those columns (which I do here). If you do
%use implicit tendon dynamics, I think you can remove the if statement
%below, but I did not test if it will work.

outputPaths_tendon_force = StdVectorString();
outputPaths_tendon_force.add('.*tendon_force');
tendon_force_table = study.analyze(trajectory, outputPaths_tendon_force);
%opensimMoco.writeTableToFile(tendon_force_table,'TendonForces.sto')


%remove all columns with the word 'implicit', since these are NaNs and
%require a user input.
for h=tendon_force_table.getNumColumns():-1:1
%   col_labels(h,1)= {num2str(h-1)};      %
%   col_labels(h,2)= tendon_force_table.getColumnLabels.get(h-1); 
%   
  if contains(string(tendon_force_table.getColumnLabels.get(h-1)),'implicit')
  tendon_force_table.removeColumnAtIndex(h-1)
  end
  
end
tendon_force=osimTableToStruct(tendon_force_table);


%% tendon combined
%combined struct of tendon length strain velocity and power. These will be
%merged with tendon force later on.

outputPaths_tendon_combined = StdVectorString();
outputPaths_tendon_combined.add('.*tendon_length');
outputPaths_tendon_combined.add('.*tendon_strain');
outputPaths_tendon_combined.add('.*tendon_velocity');
outputPaths_tendon_combined.add('.*tendon_power');
tendon_combined_table = study.analyze(trajectory, outputPaths_tendon_combined);
%opensimMoco.writeTableToFile(tendon_length_table,'TendonLengths.sto')
tendon_combined = osimTableToStruct(tendon_combined_table);

%% Extract Joint reactions


 JR_paths=StdVectorString();
 
%%%% For all the joints:
%  JR_paths.add('.*reaction_on_parent');
JR_paths.add('.*reaction_on_child');


%%%% Specific midshaft joints: %YOU'LL HAVE TO SPECIFY THE RIGHT FRAME
%%%% LATER ON IF YOU CHOOSE THIS
%  JR_paths.add('/jointset/MT_midshaft_l\|reaction_on_child');
%  JR_paths.add('/jointset/MT_midshaft_r\|reaction_on_child'); 


%%%% All midshaft joints: %YOU'LL HAVE TO SPECIFY THE RIGHT FRAME
%%%% LATER ON IF YOU CHOOSE THIS
% JR_paths.add('.*midshaft_l\|reaction_on_child');
% JR_paths.add('.*midshaft_r\|reaction_on_child'); 
 


JR_outputs_table = opensimSimulation.analyzeSpatialVec(model, ST_table, controls_table, JR_paths).flatten(); %Flatten turns a TimeSeriesTableSpatialVec into a TimeSeriesTable, with 6 columns for each spatialvec
JR_outputs = osimTableToStruct (JR_outputs_table); %%% Now they are in a struct, in global reference frame

%JR_outputs = fixfieldnames(JR_outputs); %This doesn't work.
JRHeaders= fieldnames(JR_outputs);

statesTraj= trajectory.exportToStatesTrajectory(model); %get a StatesTrajectory

%%% Cell array
for i = 1:length(JRHeaders) -1
Joint_reactions (:,i) = JR_outputs.(JRHeaders{i,1});
end

[~,n] = size(Joint_reactions);


for i = 1:statesTraj.getSize  %loop through each timepoint in the trajectory
    state=statesTraj.get(i-1);
    model.realizeDynamics(state);      
    for j = 1:(n/6)
    
    Torque_ground = Vec3(Joint_reactions(i,j*6 -5), Joint_reactions(i,j*6 -4), Joint_reactions(i,j*6 -3));
    Force_ground  = Vec3(Joint_reactions(i,j*6 -2), Joint_reactions(i,j*6 -1), Joint_reactions(i,j*6   ));
    
    ground = model.getGround();
    child_frame = model.getJointSet().get(j-1).getChildFrame; %it is worth checking if these frames
    %correspond to the right joints as in JR_outputs_table
                                                             
    Torque_local =  ground.expressVectorInAnotherFrame(state, Torque_ground, child_frame);
    Force_local  =  ground.expressVectorInAnotherFrame(state,  Force_ground, child_frame);
    
    
    joint_reactions_local(i,j*6 -5) = Torque_local.get(0);
    joint_reactions_local(i,j*6 -4) = Torque_local.get(1);
    joint_reactions_local(i,j*6 -3) = Torque_local.get(2);
    
    joint_reactions_local(i,j*6 -2) = Force_local.get(0);
    joint_reactions_local(i,j*6 -1) = Force_local.get(1);
    joint_reactions_local(i,j*6   ) = Force_local.get(2);
    end

end




%% trim all the fieldnames using a subfunction called fixfieldnames
states=fixfieldnames(states);
controls=fixfieldnames(controls);
fiber=fixfieldnames(fiber);
tendon_force=fixfieldnames(tendon_force);
tendon_combined=fixfieldnames(tendon_combined);


%%% Joint reactions are taken care of above

%% Place into a struct. 
%To allow for neater data indexing (and easier post processing), the variable
%names are extracted and placed in a cell array, and the data tables are
%stored as matrices.

Data = struct;

%% States
stateHeaders=fieldnames(states);
Data.stateHeaders=stateHeaders;  %Cell array of variable names
  
 for i=1:length(stateHeaders)    
     Data.states(:,i)=states.(stateHeaders{i,1});  %Each column of Data.states corresponds to a row of Data.statenames
end
    
%% Controls

controlHeaders=fieldnames(controls);
Data.controlHeaders=controlHeaders;  %Cell array of variable names
  
 for i=1:length(controlHeaders)    
     Data.controls(:,i)=controls.(controlHeaders{i,1});  %Each column of Data.controls corresponds to a row of Data.controlnames
 end
 
%% Fiber

fiberHeaders=fieldnames(fiber);
Data.fiberHeaders=fiberHeaders;  %Cell array of variable names
  
 for i=1:length(fiberHeaders)    
     Data.fiber(:,i)=fiber.(fiberHeaders{i,1});  %Each column of Data.fibers corresponds to a row of Data.fibernames
end

%% tendon_force & tendon_combined are merged here

tendon_forceHeaders=fieldnames(tendon_force); %these are treated separately above, we combine them with the other tendon values below
  
 for i=1:length(tendon_forceHeaders)    
     Data.tendon(:,i)=tendon_force.(tendon_forceHeaders{i,1});  %Each column of Data.tendon_force corresponds to a row of Data.tendon_forcenames
 end


tendon_combinedHeaders=fieldnames(tendon_combined); %Cell array of variable names

Data.tendonHeaders=[tendon_forceHeaders; tendon_combinedHeaders];
  
 for i=1:length(tendon_combinedHeaders)    
     Data.tendon(:,i+length(tendon_forceHeaders))=tendon_combined.(tendon_combinedHeaders{i,1});  %Each column of Data.tendon_other corresponds to a row of Data.tendon_othernames
 end

%% Joint Reactions
JRHeaders = strrep(JRHeaders,'a_jointset_','');
JRHeaders = strrep(JRHeaders,'_',' ');
JRHeaders = strrep(JRHeaders,'reaction on child 1','Mx on child');
JRHeaders = strrep(JRHeaders,'reaction on child 2','My on child');
JRHeaders = strrep(JRHeaders,'reaction on child 3','Mz on child');
JRHeaders = strrep(JRHeaders,'reaction on child 4','Fx on child');
JRHeaders = strrep(JRHeaders,'reaction on child 5','Fy on child');
JRHeaders = strrep(JRHeaders,'reaction on child 6','Fz on child');

Data.JRHeaders = JRHeaders; %Joint reaction Headers
Data.JR = joint_reactions_local;
%% provide a time vector
Data.time = time;

%% provide some whole body dynamics/kinematics & muscle metabolics

statesTraj= trajectory.exportToStatesTrajectory(model); %get a StatesTrajectory

for i = 1:statesTraj.getSize  %loop through each timepoint in the trajectory
    
    model.realizeDynamics(statesTraj.get(i-1)) %realize model stage, with current state as input
    E_kin(i,1)= model.calcKineticEnergy(statesTraj.get(i-1));
    E_pot(i,1)= model.calcPotentialEnergy(statesTraj.get(i-1)); %This includes E_pot_com and E_pot of the muscles
    
    CoM_pos(i,1)= model.calcMassCenterPosition(statesTraj.get(i-1)).get(0);%CoM_x
    CoM_pos(i,2)= model.calcMassCenterPosition(statesTraj.get(i-1)).get(1);%CoM_y
    CoM_pos(i,3)= model.calcMassCenterPosition(statesTraj.get(i-1)).get(2);%CoM_z
           
end

mass=model.getTotalMass(model.initSystem); %get the mass of your model
E_pot_com=mass*9.81*CoM_pos(:,2);  %E_pot of the CoM

Data.wholebody = [CoM_pos E_kin E_pot_com E_pot];
Data.wholebodyHeaders = {'com_x';'com_y';'com_z';'Ekin';'Epot_com';'Epot_withmusc'};


TX = trajectory.getStateMat('/jointset/groundPelvis/pelvis_tx/value');
Data.stride_length = TX(end)- TX(1);



%% Extract ground reaction forces

contactgeoset =  model.getContactGeometrySet;

for c = 1:(contactgeoset.getSize -1)

    contactnames{c,1} = contactgeoset.get(c).getName.char; 
    spheres{c} = ContactSphere.safeDownCast(model.getContactGeometrySet.get(contactnames{c,1})); %get an array of contact spheres that are downcast    
    forces{c} = SmoothSphereHalfSpaceForce.safeDownCast(model.getForceSet.get(contactnames{c,1}));
end

rad = spheres{1}.getRadius;




for s = 0:(statesTraj.getSize -1) %loop through each state
    state = statesTraj.get(s);
    model.realizeDynamics(state);
   
      
    for c = 1:length(spheres)
        sphere = spheres{c};
        xpos(s+1,c) = sphere.getFrame.findStationLocationInAnotherFrame(state, sphere.getLocation, model.getGround).get(0); %x position of the contact sphere
        ypos(s+1,c) = sphere.getFrame.findStationLocationInAnotherFrame(state, sphere.getLocation, model.getGround).get(1); %y position of the contact sphere
        zpos(s+1,c) = sphere.getFrame.findStationLocationInAnotherFrame(state, sphere.getLocation, model.getGround).get(2); %z pos
        
        contact_point(s+1,c) = ypos(s+1,c) -rad; %lowest point on the sphere;
        
        if contact_point(s+1,c)<0;
            %disp('hoi');
            contact_point(s+1,c) = contact_point(s+1,c)/2;  %if the lowest point on the sphere penetrates the ground, the point of force application is half the penetration depth
        end
        
       
        
        force = forces{c};
        
        GRF_x(s+1,c) = force.getRecordValues(state).get(0); %GRF_x in contact sphere c expressed in ground frame
        GRF_y(s+1,c) = force.getRecordValues(state).get(1); %GRF_y in contact sphere c
        GRF_z(s+1,c) = force.getRecordValues(state).get(2); %GRF_z in contact sphere c
        
        GRM_x(s+1,c) = force.getRecordValues(state).get(3); %GRM_x in contact sphere c expressed in ground frame
        GRM_y(s+1,c) = force.getRecordValues(state).get(4); %GRM_y in contact sphere c
        GRM_z(s+1,c) = force.getRecordValues(state).get(5); %GRM_z in contact sphere c
        
        %manually computed GRM
        GRM_manual = cross([xpos(s+1,c);contact_point(s+1,c);zpos(s+1,c)],[GRF_x(s+1,c);GRF_y(s+1,c);GRF_z(s+1,c)]);
        GRM_x_manual(s+1,c) = GRM_manual(1);
        GRM_y_manual(s+1,c) = GRM_manual(2);
        GRM_z_manual(s+1,c) = GRM_manual(3);
        
        HalfSpaceForce_x(s+1,c) = force.getRecordValues(state).get(6);
        HalfSpaceForce_y(s+1,c) = force.getRecordValues(state).get(7);
        HalfSpaceForce_z(s+1,c) = force.getRecordValues(state).get(8);
        
        HalfSpaceTorque_x(s+1,c) = force.getRecordValues(state).get(9);
        HalfSpaceTorque_y(s+1,c) = force.getRecordValues(state).get(10);
        HalfSpaceTorque_z(s+1,c) = force.getRecordValues(state).get(11);
    
    end
    
end

% figure;
% subplot(1,3,1)
% plot(GRM_x(:,1))
% hold on
% plot(HalfSpaceTorque_x(:,1),'--')
% title 'Moment x'
% 
% ylabel 'moment (Nm')
% 
% 
% subplot(1,3,2)
% plot(GRM_y(:,1))
% hold on
% plot(HalfSpaceTorque_y(:,1),'--')
% title 'Moment y'
% 
% 
% subplot(1,3,3)
% plot(GRM_z(:,1))
% hold on
% plot(HalfSpaceTorque_z(:,1),'--')
% legend('ContactSphereTorque', 'HalfspaceTorque')
% title 'Moment z'


Data.GRF_x = GRF_x;
Data.GRF_y = GRF_y;
Data.GRF_z = GRF_z;

Data.contactspherecentroid_x = xpos; %center of the contact sphere
Data.contactspherecentroid_y = ypos;
Data.contactspherecentroid_z = zpos;


Data.GRFcontactheaders = contactnames;


fore_idx = contains(contactnames,'fore');
hind_idx = contains(contactnames,'hind');
right_idx = contains(contactnames,'_r');
left_idx = contains(contactnames,'_l');


foreright_idx = find(fore_idx+right_idx == 2);
Data.GRF_foreright = [sum(GRF_x(:,foreright_idx),2) sum(GRF_y(:,foreright_idx),2) sum(GRF_z(:,foreright_idx),2)];

foreleft_idx = find(fore_idx+left_idx == 2);
Data.GRF_foreleft = [sum(GRF_x(:,foreleft_idx),2) sum(GRF_y(:,foreleft_idx),2) sum(GRF_z(:,foreleft_idx),2)];

hindright_idx = find(hind_idx+right_idx == 2);
Data.GRF_hindright = [sum(GRF_x(:,hindright_idx),2) sum(GRF_y(:,hindright_idx),2) sum(GRF_z(:,hindright_idx),2)];

hindleft_idx = find(hind_idx+left_idx == 2);
Data.GRF_hindleft = [sum(GRF_x(:,hindleft_idx),2) sum(GRF_y(:,hindleft_idx),2) sum(GRF_z(:,hindleft_idx),2)];

Data.GRF_perleg_headers = {'GRF_x';'GRF_y'; 'GRF_z'};


legs = {'fore_right';'fore_left';'hind_right';'hind_left'};
legs_idx = [foreright_idx';foreleft_idx';hindright_idx';hindleft_idx'];


cont_height = ypos - rad; %lowest point of each contact is the centroid height minus the radius

ground_cont_loc{1} = xpos;
ground_cont_loc{2} = cont_height;
ground_cont_loc{3} = zpos;




for l = 1:length(legs) %for each leg
    
    for tp = 1:statesTraj.getSize()  %time points
        
        
        
        intersect = (cont_height(tp,legs_idx(l,:))<=0); % computes if there are intersections with the ground
        
        x = sum(ground_cont_loc{1}(tp,legs_idx(l,intersect)).*GRF_y(tp,legs_idx(l,intersect))) / sum(GRF_y(tp,legs_idx(l,intersect))); %average x pos weighted by GRF_y magnitude
        y = sum(ground_cont_loc{2}(tp,legs_idx(l,intersect)).*GRF_y(tp,legs_idx(l,intersect))) / sum(GRF_y(tp,legs_idx(l,intersect)));
        z = sum(ground_cont_loc{3}(tp,legs_idx(l,intersect)).*GRF_y(tp,legs_idx(l,intersect))) / sum(GRF_y(tp,legs_idx(l,intersect)));
        
        
        HalfSpaceTorques = [sum(HalfSpaceTorque_x(tp,legs_idx(l,:))) sum(HalfSpaceTorque_y(tp,legs_idx(l,:))) sum(HalfSpaceTorque_z(tp,legs_idx(l,:)))];
        HalfSpaceForces = [sum(HalfSpaceForce_x(tp,legs_idx(l,:))) sum(HalfSpaceForce_y(tp,legs_idx(l,:))) sum(HalfSpaceForce_z(tp,legs_idx(l,:)))];
        
        
        GRM = [sum(GRM_x_manual(tp,legs_idx(l,:))) sum(GRM_y_manual(tp,legs_idx(l,:))) sum(GRM_z_manual(tp,legs_idx(l,:)))];
        
        COP_x(tp,1) = HalfSpaceTorques(3)/HalfSpaceForces(2);
        COP_y(tp,1) = 0;
        COP_z(tp,1) = -HalfSpaceTorques(1)/HalfSpaceForces(2);
        
        x_manual(tp,1) = GRM(3)/sum(GRF_y(tp,legs_idx(l,:)));
        y_manual(tp,1) = 0;
        z_manual(tp,1) = -GRM(1)/sum(GRF_y(tp,legs_idx(l,:)));
        
        
        
        COP(tp,1:3) = [x y z];
        if sum(intersect >= 1) %if there is at least 1 intersection, then we are in contact with the ground
            intersections(tp,l) = 1;
        else
            intersections(tp,l) = 0;
            
            COP(tp,1:3) = [0 0 0];
        end
        
        
        if l ==1
            
            
            Data.COP_foreright = [COP_x, COP_y, COP_z];
            %Data.COP_foreright_manual = [x_manual, y_manual, z_manual];
            
            
        elseif l==2
          
            Data.COP_foreleft = [COP_x, COP_y, COP_z];
            %Data.COP_foreleft_manual = [x_manual, y_manual, z_manual];
            
            
            
        elseif l==3
            
            Data.COP_hindright = [COP_x, COP_y, COP_z];
            %Data.COP_hindright_manual = [x_manual, y_manual, z_manual];
            
            
        elseif l==4
            
            Data.COP_hindleft = [COP_x, COP_y, COP_z];
            %Data.COP_hindleft_manual = [x_manual, y_manual, z_manual];
            
        end
        
    end
end


Data.COPHeaders = {'Center of Pressure, x';'Center of Pressure, y';'Center of Pressure, z'};

df_kin = sum(intersections(1:end-1,:))/length(intersections(1:end-1,:));
Data.df_kin = df_kin;
Data.intersections = intersections; 
Data.legorder = legs;


% % 
% % df_kin = sum(intersections)/length(intersections);
% % Data.df_kin = df_kin;
% % 
% % Data.COP_3D = COP_3D; %point of force application right foot
% % Data.COP_3D_headers = {'Point of force application right foot, x';'Point of force application right foot, y';'Point of force application right foot, z'};
% % 
% % %Data.right_foot_ground_intersect = intersections;
% % 
% % %df_threshold10N = sum(Data.contacts(:,8)>=10)/(nodes*4+1);

%% Some basic model parameters

Data.body_mass = model.getTotalMass(model.initSystem);


for i = 1:model.getMuscles.getSize;
Data.muscle_names{i,1}=[model.getMuscles.get(i-1).getName().toCharArray]'; %toCharArray provides a col vector, so transpose it

end

%% Compute ligament forces

ligamentNames = {};

for fs = 1:(model.getForceSet.getSize)
   
   force = model.getForceSet.get(fs-1); 
    
   if contains(force.getConcreteClassName.char,'Ligament')
       ligamentNames{end+1,1} = force.getName.char;
   end
   
      
end


if length(ligamentNames)>=1  % if the model has no ligaments, we skip this step

    for l = 1:length(ligamentNames)
        
        lig{l} = Ligament.safeDownCast(model.getForceSet.get(ligamentNames{l,1}));
        
    end
    
    
    for s = 0:(statesTraj.getSize -1) %loop through each state
        state = statesTraj.get(s);
        model.realizeDynamics(state);
        
        
        for l = 1:length(ligamentNames)
            
            ligamentForces(s+1,l) = lig{l}.getTension(state);
        end
        
        
    end

    
    
    Data.ligamentForces= ligamentForces;
    Data.ligamentNames = ligamentNames;

end

%% Muscle metabolics
outputPaths_metabolics = StdVectorString();
outputPaths_metabolics.add('.*total_metabolic_rate');
outputPaths_metabolics.add('.*total_activation_rate');
outputPaths_metabolics.add('.*total_maintenance_rate');
outputPaths_metabolics.add('.*total_shortening_rate');
outputPaths_metabolics.add('.*total_mechanical_work_rate');
outputPaths_metabolics.add('.*metabolic_cost_TOTAL');


metabolics_table=study.analyze(trajectory, outputPaths_metabolics);

metabolics_struct=osimTableToStruct(metabolics_table);
metabolics_struct = fixfieldnames(metabolics_struct);


metabolicsHeaders=fieldnames(metabolics_struct);
Data.metabolicsHeaders=metabolicsHeaders;  %Cell array of variable names
  
for i=1:length(Data.metabolicsHeaders)    
     Data.metabolics(:,i)=metabolics_struct.(Data.metabolicsHeaders{i,1});  %Each column of Data.contacts corresponds to a row of Data.contactheaders
end

dt = mean(diff(Data.time));
MCOT = (((sum(Data.metabolics(:,4))*dt) /Data.body_mass) /Data.stride_length);

Data.MCOT = MCOT;

end

function struct=fixfieldnames(struct)

%list of unwanted strings in the fieldnames of the struct. You will
%probably have to tune this if your model changes. It's best to keep
%stringlist empty first, and then see what string expressions you would
%like to remove from the column headers
stringlist={'a_jointset_','a_forceset_','groundPelvis_','hip_l_','hip_r_','knee_l_','knee_r_','ankle_l_','ankle_r_',...
    'SCT_l_','SCT_r_','shoulder_l_','shoulder_r_','elbow_l_','elbow_r_','wrist_l_','wrist_r_','MTP_r_','MTP_l_','a_metabolic_cost_'};


 %get the old fieldnames
old_fieldnames=fieldnames(struct);

%trim the unwanted strings
new_fieldnames=erase(old_fieldnames,stringlist);


for i=1:length(new_fieldnames)
    struct.(new_fieldnames{i,1})=struct.(old_fieldnames{i,1}); %new field is the same as the corresponding old field
end
    
 struct = rmfield(struct,old_fieldnames) ; %this also removes the time vector.

 clear new_fieldnames old_fieldnames
end

 
