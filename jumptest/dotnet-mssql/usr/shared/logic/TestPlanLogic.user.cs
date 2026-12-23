
using System;


namespace jumptest
{
   
    public interface ITestPlanUserLogic : ITestPlanLogic
    {
        // User-defined methods
    }

    public class TestPlanUserLogic : TestPlanLogic, ITestPlanUserLogic
    {
        public TestPlanUserLogic()
        {
           
        }
        
    }
}

