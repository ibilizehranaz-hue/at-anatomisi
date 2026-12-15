This folder contains two matlab scripts that perform a simulation:

HORSE11D24M_halfstride_walk_randomguess.m <--- This performs a predictive simulation in a simplified model using a Quasi-Random initial guess

HORSE17D50M_halfstride_loadsimplermodelwalk.m <--- This script loads one of the converged walks (from the output folder) as the initial guess, and performs a predictive simulation using the complex 17D50M model.


extract_solution_data_horse_v9.m is a post-processing script that creates a matlab-readable .mat file with simulator outputs after an optimization is completed.
plot-horse_data_v3.m is a matlab script than can plot a few relevant outputs using an output from extract_solution_data_horse_v9

